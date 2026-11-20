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
import { calculateVertexShortsCost } from '../../../lib/vertexTokenPricing.js';

const execFileAsync = promisify(execFile);

const STORY_BEAT_HYDROGEN_PROMPT = `You are the Story Director for a viral 9:16 illustrated story reel engine.
Given a user's story idea, moral, or topic (and target language), produce a complete
beat-synced JSON storyboard designed for Nano Banana Lite image generation and FFmpeg rendering.

STRICT RULES:
1. Total spoken duration: 35–50 seconds (~95–135 words), unless a shorter/longer script is provided.
2. Break the script into 24–44 ultra-tight visual beats. Each beat MUST correspond to ONE
   spoken clause (2–6 words, ~0.7s–1.8s). Never stretch one image across multiple actions.
3. Follow the 5-Act Scale-Out Arc:
   - Act 1 (First ~15%): Tight close-up / medium shot of solo protagonist + impossible action.
   - Act 2 (~15–38%): Second character arrives, skeptical dialogue, visual gag/icon (?, !, measurement).
   - Act 3 (~38–55%): Wide pull-back revealing massive group/crowd uniting.
   - Act 4 (~55–85%): Grand aerial/climax scale, dramatic turning point, resolution.
   - Act 5 (~85–100%): Modern everyday human scene demonstrating the final moral.
4. Define a strict \`style_lock\` (2D hand-drawn storybook comic illustration, bold clean dark ink outlines,
   warm sunlit gouache painting, expressive cartoon faces, vibrant colors, crisp details, 1:1 square,
   no subtitles, no text banners, no watermarks) and a \`character_bible\` describing each recurring character's
   exact colors, clothing, markings, and proportions.
5. For every beat, assign \`camera_motion\`:
   - Default to "zoom_out" (slow 1.08 -> 1.00 pull-back) for ~70% of beats.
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
      "estimated_duration_sec": 1.0,
      "start_sec": 0.0,
      "end_sec": 1.0,
      "shot_type": "medium close-up",
      "camera_motion": "zoom_out",
      "motion_intensity": 0.08,
      "characters": ["hero"],
      "image_prompt": "exact literal scene action"
    }
  ]
}`;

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

    // 1. Optional uploaded audio handling & transcription
    let voiceoverPath = null;
    let measuredDuration = parseFloat(req.body?.audioDuration) || 0;
    let spokenTranscript = userScript || '';
    let wordTimestamps = null;

    if (audioFile?.buffer) {
      const ext = path.extname(audioFile.originalname || '.mp3') || '.mp3';
      const rawPath = path.join(audioDir, `voiceover_raw${ext}`);
      fs.writeFileSync(rawPath, audioFile.buffer);

      let audioBuf = audioFile.buffer;
      let mimeType = audioFile.mimetype || 'audio/mpeg';
      if (isVideoUpload(audioFile)) {
        const extracted = path.join(audioDir, 'voiceover.mp3');
        await extractAudioOnlyFromFile(rawPath, extracted);
        voiceoverPath = extracted;
        audioBuf = fs.readFileSync(extracted);
        mimeType = 'audio/mpeg';
      } else {
        voiceoverPath = path.join(audioDir, `voiceover${ext}`);
        fs.copyFileSync(rawPath, voiceoverPath);
      }
      measuredDuration = (await probeMediaDurationSec(voiceoverPath)) || measuredDuration || 35;
      const trans = await transcribeAudioBuffer({
        deps,
        audioBuffer: audioBuf,
        mimeType,
        durationSec: measuredDuration,
      });
      if (!spokenTranscript && trans?.transcript) spokenTranscript = trans.transcript;
      if (Array.isArray(trans?.words) && trans.words.length > 0) wordTimestamps = trans.words;
    }

    // 2. Brain 1 (gemini-4-hydrogen) -> Storyboard JSON
    const targetSec = measuredDuration
      ? Math.round(measuredDuration)
      : requestedTimingSec >= 5 && requestedTimingSec <= 60
      ? requestedTimingSec
      : 30;
    const targetBeatRange =
      targetSec <= 10
        ? '6–10'
        : targetSec <= 20
        ? '12–18'
        : targetSec <= 35
        ? '20–28'
        : '28–40';
    const directorPrompt = [
      `Create a complete Story-Beat Illustrated Reel storyboard for:`,
      `TOPIC / PROMPT: "${prompt || spokenTranscript || 'Inspiring moral fable'}"`,
      spokenTranscript
        ? `\nSTRICT SCRIPT LOCK — USE THIS EXACT SPOKEN SCRIPT VERBATIM ACROSS BEATS (do NOT invent a different story; split these exact spoken lines into tight clause-level visual beats and illustrate each clause literally):\n"""\n${spokenTranscript}\n"""\n`
        : `\nPROMPT-DRIVEN STORY — Write an original, high-retention story strictly about the user's TOPIC / PROMPT above (matching the user's requested language or the prompt's language) and split it into tight clause-level visual beats.\n`,
      `TARGET DURATION: ~${targetSec} seconds (${targetBeatRange} tight visual beats across the 5-Act Scale-Out Arc).`,
      `Return ONLY valid JSON matching the schema.`,
    ]
      .filter(Boolean)
      .join('\n');

    // Fast path: when user already provided a spoken script (and no uploaded audio),
    // start TTS + word-timestamp alignment IN PARALLEL with Hydrogen's beat-splitting!
    const earlyTtsPromise =
      !voiceoverPath && spokenTranscript
        ? (async () => {
            const ttsOut = path.join(audioDir, 'voiceover.mp3');
            const ttsRes = await synthesizeGeminiTtsAudio({
              text: spokenTranscript,
              voice,
              outputPath: ttsOut,
            });
            if (ttsRes?.ok && fs.existsSync(ttsOut)) {
              const dur = (await probeMediaDurationSec(ttsOut)) || ttsRes.duration || 30;
              const ttsBuf = fs.readFileSync(ttsOut);
              const trans = await transcribeAudioBuffer({
                deps,
                audioBuffer: ttsBuf,
                mimeType: 'audio/mpeg',
                durationSec: dur,
              });
              return {
                voiceoverPath: ttsOut,
                duration: dur,
                words: Array.isArray(trans?.words) && trans.words.length > 0 ? trans.words : null,
              };
            }
            return null;
          })().catch((e) => {
            console.warn('[StoryBeatReel] Parallel script TTS warning:', e?.message || e);
            return null;
          })
        : Promise.resolve(null);

    const [llmRes, earlyTts] = await Promise.all([
      callUnifiedDirectorLLM({
        deps,
        role: 'wonder',
        engine: 'hydrogen',
        modelOverride: 'gemini-4-hydrogen',
        systemInstruction: STORY_BEAT_HYDROGEN_PROMPT,
        userPrompt: directorPrompt,
        referenceImageDataUri,
        jsonMode: true,
        maxOutputTokens: 16384,
        temperature: spokenTranscript ? 0.35 : 0.65,
        preferGemini: true,
        timeoutMs: 180000,
      }),
      earlyTtsPromise,
    ]);

    if (earlyTts?.voiceoverPath) {
      voiceoverPath = earlyTts.voiceoverPath;
      measuredDuration = earlyTts.duration || measuredDuration;
      if (earlyTts.words) wordTimestamps = earlyTts.words;
    }

    const sb = extractJsonObject(llmRes?.text);
    if (!sb || !Array.isArray(sb.beats) || sb.beats.length === 0) {
      throw new Error('Hydrogen director did not return valid story-beat storyboard JSON.');
    }

    let totalTokenUsage = llmRes.usage || buildTokenUsage({
      systemInstruction: STORY_BEAT_HYDROGEN_PROMPT,
      userPrompt: directorPrompt,
      outputText: llmRes?.text || '',
    });

    // 3. Synthesize continuous voiceover if no audio was uploaded
    if (!voiceoverPath) {
      const fullNarration = sb.beats.map((b) => String(b.narration || '').trim()).filter(Boolean).join(' ');
      const ttsOut = path.join(audioDir, 'voiceover.mp3');
      const ttsRes = await synthesizeGeminiTtsAudio({
        text: fullNarration,
        voice,
        outputPath: ttsOut,
      });
      if (ttsRes?.ok && fs.existsSync(ttsOut)) {
        voiceoverPath = ttsOut;
        measuredDuration = (await probeMediaDurationSec(ttsOut)) || ttsRes.duration || 35;
        const ttsBuf = fs.readFileSync(ttsOut);
        const trans = await transcribeAudioBuffer({
          deps,
          audioBuffer: ttsBuf,
          mimeType: 'audio/mpeg',
          durationSec: measuredDuration,
        });
        if (Array.isArray(trans?.words) && trans.words.length > 0) {
          wordTimestamps = trans.words;
        }
      }
    }

    const finalDuration = measuredDuration || sb.beats.reduce((s, b) => s + (Number(b.estimated_duration_sec) || 1.0), 0) || 35;
    sb.beats = alignBeatsToWords(sb.beats, wordTimestamps, finalDuration);

    fs.writeFileSync(path.join(projectDir, 'storyboard.json'), JSON.stringify(sb, null, 2), 'utf-8');
    if (wordTimestamps) {
      fs.writeFileSync(path.join(projectDir, 'word_timestamps.json'), JSON.stringify(wordTimestamps, null, 2), 'utf-8');
    }

    // 4. Parallel Nano Banana Lite 1:1 image generation (rate-limit-safe batches of 2 with exponential backoff)
    const BATCH_SIZE = 2;
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const frameResults = new Array(sb.beats.length).fill(null);
    let generatedImageCount = 0;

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
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          const gen = await generateSceneImageNanoBanana({
            deps,
            prompt: imgPrompt,
            runId,
            assetId: `beat_${beatNum}`,
            referenceImageDataUri,
            aspectRatio: '1:1',
            imageModel: 'gemini-3.1-flash-lite-image',
          });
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
          console.warn(`[StoryBeatReel] Beat ${beatNum} Nano Banana Lite attempt ${attempt}/4 failed:`, err?.message || err);
        }
        if (attempt < 4) {
          await sleep(attempt * 2500);
        }
      }
      // Graceful fallback: reuse nearest already-generated frame instead of aborting the whole reel
      const fallbackFrame = frameResults.slice(0, idx).reverse().find((r) => r?.destPath && fs.existsSync(r.destPath));
      if (fallbackFrame) {
        const destPath = path.join(framesDir, `beat_${beatNum}.png`);
        fs.copyFileSync(fallbackFrame.destPath, destPath);
        frameResults[idx] = { beatId: beat.id || idx + 1, destPath, publicUrl: fallbackFrame.publicUrl };
        console.warn(`[StoryBeatReel] Beat ${beatNum} reused fallback frame ${path.basename(fallbackFrame.destPath)}`);
        return;
      }
      throw new Error(`Failed to generate Nano Banana Lite frame for beat ${beatNum}`);
    };

    for (let i = 0; i < sb.beats.length; i += BATCH_SIZE) {
      const slice = sb.beats.slice(i, i + BATCH_SIZE);
      await Promise.all(slice.map((beat, offset) => generateOneBeatFrame(beat, i + offset)));
      if (i + BATCH_SIZE < sb.beats.length) {
        await sleep(1200);
      }
    }

    // 5. Render final 1080x1920 MP4 via render_story_reel.py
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

    const finalMp4Path = path.join(projectDir, 'final_reel.mp4');
    if (!fs.existsSync(finalMp4Path)) {
      throw new Error('render_story_reel.py finished without producing final_reel.mp4');
    }

    const finalVideoUrl = `/api/story-beat-reel/media/${encodeURIComponent(runId)}/final_reel.mp4`;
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
      model: 'gemini-4-hydrogen',
      inputTokens: totalTokenUsage?.promptTokens || 0,
      outputTokens: totalTokenUsage?.completionTokens || 0,
      ttsSeconds: finalDuration,
      minShorts: Math.max(2, generatedImageCount),
    });

    return res.json({
      success: true,
      data: {
        title: sb.project_title || prompt || 'Story-Beat Comic Reel',
        format: 'storyBeatReel',
        timing: `${Math.round(finalDuration)}s`,
        beats: uiBeats,
        tokenUsage: totalTokenUsage,
        costBreakdown,
        shortsCharged: costBreakdown.shortsDeducted,
        imagesGenerated: generatedImageCount,
        audioStory: {
          runId,
          title: `${sb.hook_title?.line1_yellow || ''} ${sb.hook_title?.line2_white || ''}`.trim() || sb.project_title || 'Story-Beat Reel',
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
    console.error('[StoryBeatReel] Error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Story-Beat Reel generation failed',
    });
  }
}

