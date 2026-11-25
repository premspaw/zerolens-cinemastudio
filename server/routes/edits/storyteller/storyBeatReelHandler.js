// ─────────────────────────────────────────────────────────────────────────────
// STORY-BEAT REEL TEMPLATE HANDLER (story-beat-reel-template)
// Brain 1 (gemini-4-hydrogen) -> Continuous TTS + Word Alignment ->
// Nano Banana Lite (1:1 frames, parallel batches) ->
// render_story_reel.py (2x-supersampled zoompan + 1080x1920 letterbox + hook + ASS).
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { generateSceneImageNanoBanana } from '../shared/imageEngine.js';
import {
  resolvePythonBin,
  probeMediaDurationSec,
  synthesizeGeminiTtsAudio,
  transcribeAudioBuffer,
  isVideoUpload,
  extractAudioOnlyFromFile,
} from '../shared/media.js';
import { buildTokenUsage, addTokenUsage } from '../shared/tokenUsage.js';
import { calculateVertexShortsCost, Z_STUDIO_MARGIN_MULTIPLIER } from '../../../lib/vertexTokenPricing.js';

const execFileAsync = promisify(execFile);

const STORY_BEAT_DIRECTOR_PROMPT = `You are the Story Director for a viral 9:16 fast-beat illustrated Image Story reel engine.
Given a user's story idea, moral, or topic (and target language), produce a complete
beat-synced JSON storyboard designed for Nano Banana Lite image generation and FFmpeg rendering.

STRICT RULES:
1. Total spoken duration: 10–30 seconds (~30–85 words), matching the TARGET DURATION or exact provided script.
2. Break the script into fast, punchy visual beats matching the requested beat count (~1.0s–1.8s per beat).
   Each beat MUST correspond to ONE spoken clause (2–7 words). Never stretch one image across multiple actions.
3. Follow the 5-Act Scale-Out Arc:
   - Act 1 (First ~15%): Tight close-up / medium shot of solo protagonist + impossible action.
   - Act 2 (~15–38%): Second character arrives, skeptical dialogue, visual gag/icon (?, !, measurement).
   - Act 3 (~38–55%): Wide pull-back revealing massive group/crowd uniting.
   - Act 4 (~55–85%): Grand aerial/climax scale, dramatic turning point, resolution.
   - Act 5 (~85–100%): Modern everyday human scene or uplifting finale demonstrating the final moral.
4. Define a strict \`style_lock\` (2D hand-drawn storybook comic illustration, bold clean dark ink outlines,
   warm sunlit gouache painting, expressive cartoon faces, vibrant colors, crisp details, 1:1 square,
   no subtitles, no text banners, no watermarks — OR match the user's explicit visual style if they requested a different aesthetic)
   and a \`character_bible\` describing each recurring character's exact colors, clothing, markings, and proportions.
5. For every beat, assign \`camera_motion\`:
   - Default to "zoom_out" (slow 1.08 -> 1.00 pull-back) for ~65% of beats.
   - Use "zoom_in" (1.00 -> 1.08) for sudden shock, anger, or punchline close-ups.
   - Use "pan_right" or "pan_left" for sweeping crowds, flying, or coastlines.
6. Output ONLY valid JSON matching this schema:
{
  "project_title": "short-slug",
  "language": "en",
  "hook_title": { "line1_yellow": "Short hook line 1", "line2_white": "Short hook line 2" },
  "style_lock": "2D hand-drawn storybook comic illustration...",
  "character_bible": { "hero": "exact visual description..." },
  "bgm_mood": "emotional cinematic rising strings",
  "beats": [
    {
      "id": 1,
      "act": 1,
      "narration": "short spoken clause",
      "estimated_duration_sec": 1.3,
      "start_sec": 0.0,
      "end_sec": 1.3,
      "shot_type": "medium close-up",
      "camera_motion": "zoom_out",
      "motion_intensity": 0.08,
      "characters": ["hero"],
      "image_prompt": "exact literal scene action"
    }
  ]
}`;

const MAX_STORY_UPLOAD_BYTES = 40 * 1024 * 1024;
const MAX_STORY_DURATION_SEC = 60.5;

async function withTimeout(promise, ms, label) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function synthesizeGuaranteedVoiceover({ text, voice, outputPath, logPrefix = '[ImageStory]' }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;
  const voiceCandidates = Array.from(new Set([voice || 'IN-SLANG', 'EN-US', 'IN-SLANG']));
  for (let attempt = 0; attempt < voiceCandidates.length; attempt++) {
    const candidateVoice = voiceCandidates[attempt];
    try {
      const ttsRes = await withTimeout(
        synthesizeGeminiTtsAudio({ text: cleanText, voice: candidateVoice, outputPath }),
        60000,
        `TTS voiceover (${candidateVoice})`
      );
      if (ttsRes?.ok && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 512) {
        const dur = (await probeMediaDurationSec(outputPath)) || ttsRes.duration || 15;
        return { voiceoverPath: outputPath, duration: dur, voiceUsed: candidateVoice };
      }
    } catch (err) {
      console.warn(`${logPrefix} TTS attempt ${attempt + 1}/${voiceCandidates.length} (${candidateVoice}) failed:`, err?.message || err);
    }
    if (attempt < voiceCandidates.length - 1) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  return null;
}

function assembleNanoBananaLitePrompt(sb, beat) {
  const bible = sb.character_bible || {};
  const charList = Array.isArray(beat.characters) ? beat.characters : [];
  const charDescriptions = charList
    .map((key) => (bible[key] ? `${key}: ${bible[key]}` : key))
    .filter(Boolean)
    .join('; ');

  return [
    sb.style_lock || '2D hand-drawn storybook comic illustration, bold clean dark ink outlines, warm sunlit gouache painting, 1:1 square, no subtitles, no text banners, no watermarks',
    charDescriptions ? `Characters in scene: ${charDescriptions}.` : '',
    beat.shot_type ? `Shot framing: ${beat.shot_type}.` : '',
    `Scene action: ${beat.image_prompt || beat.narration || 'storybook scene'}.`,
    'Aspect ratio: 1:1 square. Full bleed illustration with zero borders, zero UI, zero captions.',
  ]
    .filter(Boolean)
    .join('\n');
}

function alignBeatsToWords(beats, words, totalDurationSec) {
  if (!Array.isArray(beats) || beats.length === 0) return [];
  const dur = Math.max(4, Number(totalDurationSec) || 15);

  if (!Array.isArray(words) || words.length === 0) {
    const totalEst = beats.reduce((s, b) => s + (Number(b.estimated_duration_sec) || 1.0), 0) || dur;
    let cursor = 0;
    return beats.map((b, idx) => {
      const ratio = (Number(b.estimated_duration_sec) || 1.0) / totalEst;
      const bDur = Math.max(0.45, +(ratio * dur).toFixed(2));
      const start = idx === 0 ? 0.0 : +cursor.toFixed(2);
      const end = idx === beats.length - 1 ? +(dur + 0.4).toFixed(2) : +(start + bDur).toFixed(2);
      cursor = end;
      return { ...b, start_sec: start, end_sec: end };
    });
  }

  let wordCursor = 0;
  const aligned = beats.map((b, idx) => {
    const clauseWords = String(b.narration || '').trim().split(/\s+/).filter(Boolean);
    const count = Math.max(1, clauseWords.length);
    const startWord = words[Math.min(wordCursor, words.length - 1)];
    const startSec = idx === 0 ? 0.0 : Math.max(0, Number(startWord?.start) || 0);
    wordCursor = Math.min(words.length, wordCursor + count);
    return { ...b, start_sec: +startSec.toFixed(2) };
  });

  for (let i = 0; i < aligned.length; i++) {
    if (i < aligned.length - 1) {
      const nextStart = Math.max(aligned[i].start_sec + 0.35, aligned[i + 1].start_sec);
      aligned[i].end_sec = +nextStart.toFixed(2);
      aligned[i + 1].start_sec = aligned[i].end_sec;
    } else {
      aligned[i].end_sec = +Math.max(aligned[i].start_sec + 0.5, dur + 0.4).toFixed(2);
    }
  }
  return aligned;
}

export async function handleStoryBeatReel(req, res, deps = {}) {
  const reportProgress = (stage, progressText) => {
    try {
      req.editsJob?.setProgress?.(stage, progressText);
    } catch (_) {}
  };

  try {
    const filesMap = {};
    if (Array.isArray(req.files)) {
      for (const f of req.files) filesMap[f.fieldname] = f;
    } else if (req.files && typeof req.files === 'object') {
      for (const [k, v] of Object.entries(req.files)) {
        filesMap[k] = Array.isArray(v) ? v[0] : v;
      }
    }

    const audioFile = filesMap.audio || req.file || null;
    const refImgFile = filesMap.referenceImage || null;
    const prompt = String(req.body?.prompt || '').trim();
    const userScript = String(req.body?.userScript || '').trim();
    const voice = String(req.body?.voice || 'IN-SLANG').trim();
    const timingStr = String(req.body?.timing || '').trim();
    const requestedTimingSec = parseInt(timingStr.replace(/\D/g, ''), 10) || 0;
    const rawRunId = String(req.body?.runId || `sbr-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const runId = rawRunId || `sbr-${Date.now()}`;

    if (audioFile?.buffer && audioFile.buffer.length > MAX_STORY_UPLOAD_BYTES) {
      return res.status(400).json({
        success: false,
        error: 'Uploaded audio/video exceeds the 25 MB limit for Z Animator. Please trim or compress the file.',
      });
    }

    const projectDir = path.join(process.cwd(), 'workspace', 'reels', runId);
    const framesDir = path.join(projectDir, 'frames');
    const audioDir = path.join(projectDir, 'audio');
    fs.mkdirSync(framesDir, { recursive: true });
    fs.mkdirSync(audioDir, { recursive: true });

    let referenceImageDataUri = null;
    if (refImgFile?.buffer) {
      const mime = refImgFile.mimetype || 'image/png';
      referenceImageDataUri = `data:${mime};base64,${refImgFile.buffer.toString('base64')}`;
    } else if (typeof req.body?.referenceImage === 'string' && req.body.referenceImage.startsWith('data:image/')) {
      referenceImageDataUri = req.body.referenceImage;
    }

    // 1. Optional uploaded audio/video handling & transcription
    // Always normalize to audio/voiceover.mp3 so render_story_reel.py ALWAYS finds & muxes the user's audio
    // regardless of whether they uploaded .m4a, .aac, .ogg, .webm, .wav, .mp3, .mp4, or .mov!
    let voiceoverPath = null;
    let measuredDuration = parseFloat(req.body?.audioDuration) || 0;
    let spokenTranscript = userScript || '';
    let wordTimestamps = null;

    if (audioFile?.buffer) {
      reportProgress('transcribing', 'Extracting & transcribing your uploaded audio...');
      const ext = path.extname(audioFile.originalname || '.mp3') || '.mp3';
      const rawPath = path.join(audioDir, `voiceover_raw${ext}`);
      fs.writeFileSync(rawPath, audioFile.buffer);

      const normalizedMp3 = path.join(audioDir, 'voiceover.mp3');
      let audioBuf = audioFile.buffer;
      let mimeType = 'audio/mpeg';
      try {
        await extractAudioOnlyFromFile(rawPath, normalizedMp3);
        voiceoverPath = normalizedMp3;
        audioBuf = fs.readFileSync(normalizedMp3);
      } catch (extractErr) {
        if (!isVideoUpload(audioFile) && /\.mp3$/i.test(ext)) {
          fs.copyFileSync(rawPath, normalizedMp3);
          voiceoverPath = normalizedMp3;
          audioBuf = fs.readFileSync(normalizedMp3);
        } else {
          throw new Error(extractErr?.message || 'Could not extract audio from your uploaded file.');
        }
      }

      measuredDuration = (await probeMediaDurationSec(voiceoverPath)) || measuredDuration || 20;
      if (measuredDuration > MAX_STORY_DURATION_SEC) {
        return res.status(400).json({
          success: false,
          error: `Uploaded audio is ${Math.round(measuredDuration)}s — Z Animator max limit is 60s. Please trim to 60s or less.`,
        });
      }

      if (typeof req.body?.preTranscribedText === 'string' && req.body.preTranscribedText.trim()) {
        spokenTranscript = spokenTranscript || req.body.preTranscribedText.trim();
        try {
          const parsedWords = JSON.parse(String(req.body.preTranscribedWords || '[]'));
          if (Array.isArray(parsedWords) && parsedWords.length > 0) wordTimestamps = parsedWords;
        } catch (_) {}
      } else {
        const trans = await transcribeAudioBuffer({
          deps,
          audioBuffer: audioBuf,
          mimeType,
          durationSec: measuredDuration,
        });
        if (!spokenTranscript && trans?.transcript) spokenTranscript = String(trans.transcript).trim();
        if (Array.isArray(trans?.words) && trans.words.length > 0) wordTimestamps = trans.words;
      }

      if (!spokenTranscript && !prompt) {
        return res.status(400).json({
          success: false,
          error: 'Could not hear clear speech in the uploaded audio. Please upload clearer audio or add a short story prompt.',
        });
      }
    }

    // 2. Main Brain -> Storyboard JSON
    // STRICT DURATION LAW: If audio was uploaded, ignore chat-bar timing completely and lock to measured audio duration (up to 60s).
    reportProgress('storyboarding', 'Directing fast-beat Image Story...');
    const targetSec = measuredDuration > 0
      ? Math.max(4, Math.min(60, Math.round(measuredDuration)))
      : requestedTimingSec >= 5 && requestedTimingSec <= 60
      ? requestedTimingSec
      : 20;
    const targetBeatRange =
      targetSec <= 10
        ? '5–8'
        : targetSec <= 20
        ? '9–14'
        : targetSec <= 35
        ? '14–20'
        : '18–26';
    const directorPrompt = [
      `Create a complete fast-beat Image Story illustrated reel storyboard for:`,
      prompt ? `USER CREATIVE / STYLE / CHARACTER DIRECTION: "${prompt}"` : '',
      `CORE STORY CONTEXT: "${spokenTranscript || prompt || 'Inspiring visual story'}"`,
      spokenTranscript
        ? `\nSTRICT AUDIO SCRIPT LOCK — USE THIS EXACT SPOKEN AUDIO TRANSCRIPT VERBATIM ACROSS BEATS (do NOT invent a different story; split these exact spoken lines into tight clause-level visual beats so every beat's image directly depicts what is spoken at that moment, styled & cast according to any USER CREATIVE / STYLE / CHARACTER DIRECTION above):\n"""\n${spokenTranscript}\n"""\n`
        : `\nPROMPT-DRIVEN STORY — Understand the context of the user's prompt above (even if brief, invent a complete, vivid beginning-middle-payoff narrative arc and character sheet) and split it into tight clause-level visual beats.\n`,
      `TARGET DURATION: ~${targetSec} seconds (${targetBeatRange} tight visual beats across the 5-Act Scale-Out Arc).`,
      `Return ONLY valid JSON matching the schema.`,
    ]
      .filter(Boolean)
      .join('\n');

    // Fast path: when user already provided a spoken script (and no uploaded audio),
    // start TTS + word-timestamp alignment IN PARALLEL with beat-splitting!
    const earlyTtsPromise =
      !voiceoverPath && spokenTranscript
        ? (async () => {
            const ttsOut = path.join(audioDir, 'voiceover.mp3');
            const tts = await synthesizeGuaranteedVoiceover({
              text: spokenTranscript,
              voice,
              outputPath: ttsOut,
              logPrefix: '[ImageStory]',
            });
            if (tts?.voiceoverPath) {
              const ttsBuf = fs.readFileSync(tts.voiceoverPath);
              const trans = await transcribeAudioBuffer({
                deps,
                audioBuffer: ttsBuf,
                mimeType: 'audio/mpeg',
                durationSec: tts.duration,
              }).catch(() => null);
              return {
                voiceoverPath: tts.voiceoverPath,
                duration: tts.duration,
                words: Array.isArray(trans?.words) && trans.words.length > 0 ? trans.words : null,
              };
            }
            return null;
          })().catch((e) => {
            console.warn('[ImageStory] Parallel script TTS warning:', e?.message || e);
            return null;
          })
        : Promise.resolve(null);

    const runDirector = async (engineName, modelOverride) =>
      callUnifiedDirectorLLM({
        deps,
        role: 'wonder',
        engine: engineName,
        modelOverride,
        systemInstruction: STORY_BEAT_DIRECTOR_PROMPT,
        userPrompt: directorPrompt,
        referenceImageDataUri,
        jsonMode: true,
        maxOutputTokens: 16384,
        temperature: spokenTranscript ? 0.35 : 0.65,
        preferGemini: true,
        timeoutMs: 150000,
      });

    let llmRes = null;
    let sb = null;
    try {
      const [neonRes, earlyTts] = await Promise.all([
        runDirector('neon', 'gemini-4-neon'),
        earlyTtsPromise,
      ]);
      llmRes = neonRes;
      if (earlyTts?.voiceoverPath) {
        voiceoverPath = earlyTts.voiceoverPath;
        measuredDuration = earlyTts.duration || measuredDuration;
        if (earlyTts.words) wordTimestamps = earlyTts.words;
      }
      sb = extractJsonObject(llmRes?.text);
    } catch (neonErr) {
      console.warn('[ImageStory] Gemini 4 Neon director failed, falling back to Hydrogen:', neonErr?.message || neonErr);
      const earlyTts = await earlyTtsPromise;
      if (earlyTts?.voiceoverPath) {
        voiceoverPath = earlyTts.voiceoverPath;
        measuredDuration = earlyTts.duration || measuredDuration;
        if (earlyTts.words) wordTimestamps = earlyTts.words;
      }
    }

    if (!sb || !Array.isArray(sb.beats) || sb.beats.length === 0) {
      reportProgress('storyboarding', 'Refining story beats with Gemini 4 Hydrogen...');
      llmRes = await runDirector('hydrogen', 'gemini-4-hydrogen');
      sb = extractJsonObject(llmRes?.text);
    }

    if (!sb || !Array.isArray(sb.beats) || sb.beats.length === 0) {
      throw new Error('Director did not return valid Image Story storyboard JSON. Please retry.');
    }

    // Normalize beat IDs to strict sequential integers 1..N (cap at 24 beats max for 30s)
    sb.beats = sb.beats.slice(0, 24).map((b, i) => ({
      ...b,
      id: i + 1,
    }));

    let totalTokenUsage = llmRes?.usage || buildTokenUsage({
      systemInstruction: STORY_BEAT_DIRECTOR_PROMPT,
      userPrompt: directorPrompt,
      outputText: llmRes?.text || '',
    });

    // 3. Guaranteed continuous voiceover synthesis if no audio was uploaded
    if (!voiceoverPath) {
      reportProgress('voiceover', 'Synthesizing story voiceover narration...');
      const fullNarration = sb.beats
        .map((b) => String(b.narration || '').trim())
        .filter(Boolean)
        .join(' ');
      if (!fullNarration) {
        throw new Error('Story narration was empty — could not synthesize voiceover audio.');
      }
      const ttsOut = path.join(audioDir, 'voiceover.mp3');
      const tts = await synthesizeGuaranteedVoiceover({
        text: fullNarration,
        voice,
        outputPath: ttsOut,
        logPrefix: '[ImageStory]',
      });
      if (!tts?.voiceoverPath) {
        throw new Error('Voiceover audio synthesis failed after retries. Please try again.');
      }
      voiceoverPath = tts.voiceoverPath;
      measuredDuration = tts.duration || targetSec;
      const ttsBuf = fs.readFileSync(voiceoverPath);
      const trans = await transcribeAudioBuffer({
        deps,
        audioBuffer: ttsBuf,
        mimeType: 'audio/mpeg',
        durationSec: measuredDuration,
      }).catch(() => null);
      if (Array.isArray(trans?.words) && trans.words.length > 0) {
        wordTimestamps = trans.words;
      }
    }

    const finalDuration = measuredDuration || sb.beats.reduce((s, b) => s + (Number(b.estimated_duration_sec) || 1.2), 0) || targetSec;
    sb.beats = alignBeatsToWords(sb.beats, wordTimestamps, finalDuration);

    fs.writeFileSync(path.join(projectDir, 'storyboard.json'), JSON.stringify(sb, null, 2), 'utf-8');
    if (wordTimestamps) {
      fs.writeFileSync(path.join(projectDir, 'word_timestamps.json'), JSON.stringify(wordTimestamps, null, 2), 'utf-8');
    }

    // 4. Parallel Nano Banana Lite 1:1 image generation (batches of 4 + per-image 55s timeout; no artificial inter-batch sleep unless retrying)
    const BATCH_SIZE = 4;
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const frameResults = new Array(sb.beats.length).fill(null);
    let generatedImageCount = 0;
    const imgStageStart = Date.now();

    // Add estimated audio transcription / alignment tokens (~32 tok/sec input + transcript output)
    if (measuredDuration > 0) {
      const audioPromptTok = Math.round(measuredDuration * 32) + 120;
      const audioOutTok = Math.max(80, Math.round((sb.beats.map((b) => b.narration || '').join(' ').length || 200) / 3));
      totalTokenUsage = addTokenUsage(totalTokenUsage, {
        promptTokens: audioPromptTok,
        completionTokens: audioOutTok,
        totalTokens: audioPromptTok + audioOutTok,
        estimated: true,
      });
    }

    const generateOneBeatFrame = async (beat, idx) => {
      const beatNum = String(beat.id || idx + 1).padStart(3, '0');
      const imgPrompt = assembleNanoBananaLitePrompt(sb, beat);
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const gen = await withTimeout(
            generateSceneImageNanoBanana({
              deps,
              prompt: imgPrompt,
              runId,
              assetId: `beat_${beatNum}`,
              referenceImageDataUri,
              aspectRatio: '1:1',
              imageModel: 'gemini-3.1-flash-lite-image',
            }),
            55000,
            `Nano Banana Lite beat ${beatNum}`
          );
          if (gen?.filePath && fs.existsSync(gen.filePath)) {
            const destPath = path.join(framesDir, `beat_${beatNum}.png`);
            fs.copyFileSync(gen.filePath, destPath);
            generatedImageCount += 1;
            if (gen.usage) {
              totalTokenUsage = addTokenUsage(totalTokenUsage, gen.usage);
            }
            frameResults[idx] = { beatId: beat.id || idx + 1, destPath, publicUrl: gen.publicUrl };
            return;
          }
        } catch (err) {
          console.warn(`[ImageStory] Beat ${beatNum} Nano Banana Lite attempt ${attempt}/3 failed:`, err?.message || err);
        }
        if (attempt < 3) {
          await sleep(attempt * 1800);
        }
      }
      // Mark for post-pass reuse so even beat 1 can reuse a valid generated frame without failing the whole reel
      frameResults[idx] = null;
    };

    for (let i = 0; i < sb.beats.length; i += BATCH_SIZE) {
      const slice = sb.beats.slice(i, i + BATCH_SIZE);
      const batchEnd = Math.min(sb.beats.length, i + slice.length);
      reportProgress('illustrating', `Illustrating scenes ${i + 1}–${batchEnd} of ${sb.beats.length} (Nano Banana Lite)...`);
      await Promise.all(slice.map((beat, offset) => generateOneBeatFrame(beat, i + offset)));
    }
    req.editsJob?.recordStage?.('nanoBananaImagesMs', Date.now() - imgStageStart, {
      model: 'gemini-3.1-flash-lite-image',
      totalTokens: generatedImageCount * 1290,
    });

    const firstValidFrame = frameResults.find((r) => r?.destPath && fs.existsSync(r.destPath));
    if (!firstValidFrame) {
      throw new Error('Nano Banana Lite could not generate story images. Please retry.');
    }
    for (let idx = 0; idx < sb.beats.length; idx++) {
      if (!frameResults[idx]) {
        const beatNum = String(sb.beats[idx].id || idx + 1).padStart(3, '0');
        const nearest =
          frameResults.slice(0, idx).reverse().find((r) => r?.destPath && fs.existsSync(r.destPath)) ||
          firstValidFrame;
        const destPath = path.join(framesDir, `beat_${beatNum}.png`);
        fs.copyFileSync(nearest.destPath, destPath);
        frameResults[idx] = { beatId: sb.beats[idx].id || idx + 1, destPath, publicUrl: nearest.publicUrl };
        console.warn(`[ImageStory] Beat ${beatNum} reused fallback frame ${path.basename(nearest.destPath)}`);
      }
    }

    // 5. Render final 1080x1920 MP4 via render_story_reel.py
    const renderStageStart = Date.now();
    reportProgress('rendering', 'Rendering 1080×1920 video with camera motion, captions & audio...');
    const pyBin = resolvePythonBin();
    const scriptPath = path.join(
      process.cwd(),
      '.agents',
      'skills',
      'story-beat-reel-template',
      'scripts',
      'render_story_reel.py'
    );
    await execFileAsync(pyBin, [scriptPath, '--project', projectDir], {
      timeout: 300000,
      maxBuffer: 20 * 1024 * 1024,
    });
    req.editsJob?.recordStage?.('ffmpegRenderMs', Date.now() - renderStageStart);

    const finalMp4Path = path.join(projectDir, 'final_reel.mp4');
    if (!fs.existsSync(finalMp4Path)) {
      throw new Error('render_story_reel.py finished without producing final_reel.mp4');
    }

    // Persist final MP4 to R2 if configured so multi-instance / mobile playback & download never 404
    let r2VideoUrl = null;
    if (deps?.storage?.isR2Configured?.() && typeof deps?.storage?.uploadToR2 === 'function') {
      try {
        reportProgress('uploading', 'Finalizing video for instant playback & download...');
        const mp4Buf = fs.readFileSync(finalMp4Path);
        r2VideoUrl = await deps.storage.uploadToR2(mp4Buf, `story-beat-reels/${runId}/final_reel.mp4`, 'video/mp4');
      } catch (r2Err) {
        console.warn('[ImageStory] R2 upload warning (using local endpoint):', r2Err?.message || r2Err);
      }
    }

    const finalVideoUrl = r2VideoUrl || `/api/story-beat-reel/media/${encodeURIComponent(runId)}/final_reel.mp4`;
    const uiBeats = sb.beats.map((b, i) => ({
      id: b.id || i + 1,
      label: `ACT ${b.act || 1}`,
      start: b.start_sec,
      end: b.end_sec,
      durNum: +(b.end_sec - b.start_sec).toFixed(2),
      duration: `${+(b.end_sec - b.start_sec).toFixed(2)}s`,
      headline: i === 0 ? `${sb.hook_title?.line1_yellow || ''} ${sb.hook_title?.line2_white || ''}`.trim() : '',
      script: b.narration || '',
      visualDesc: b.image_prompt || '',
      motion: b.camera_motion || 'zoom_out',
      camera: b.camera_motion || 'zoom_out',
      tone: 'tension',
      assetUrl: frameResults[i]?.publicUrl || '',
    }));

    const costBreakdown = calculateVertexShortsCost({
      model: 'gemini-4-neon',
      inputTokens: totalTokenUsage?.promptTokens || 0,
      outputTokens: totalTokenUsage?.completionTokens || 0,
      ttsSeconds: finalDuration,
      marginMultiplier: Z_STUDIO_MARGIN_MULTIPLIER,
      minShorts: Math.max(2, generatedImageCount),
    });

    return res.json({
      success: true,
      data: {
        title: sb.project_title || prompt || 'Image Story',
        format: 'storyBeatReel',
        timing: `${Math.round(finalDuration)}s`,
        beats: uiBeats,
        tokenUsage: totalTokenUsage,
        costBreakdown,
        shortsCharged: costBreakdown.shortsDeducted,
        imagesGenerated: generatedImageCount,
        audioStory: {
          runId,
          title: `${sb.hook_title?.line1_yellow || ''} ${sb.hook_title?.line2_white || ''}`.trim() || sb.project_title || 'Image Story',
          aspectRatio: '9:16',
          duration: finalDuration,
          totalDuration: finalDuration,
          style: 'storyBeatReel',
          finalVideoUrl,
          scenes: uiBeats,
        },
      },
    });
  } catch (err) {
    console.error('[ImageStory] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Image Story generation failed',
    });
  }
}

